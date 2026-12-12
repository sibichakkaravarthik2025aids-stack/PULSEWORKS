const pdfParse = require('pdf-parse')
const mammoth = require('mammoth')
const { DocumentChunk } = require('../models/Document')

const chunkSize = 1400
const chunkOverlap = 220

async function extractText(file) {
  if (file.mimetype === 'application/pdf') return (await pdfParse(file.buffer)).text
  if (file.mimetype.includes('wordprocessingml')) return (await mammoth.extractRawText({ buffer: file.buffer })).value
  return file.buffer.toString('utf8')
}

function splitIntoChunks(text) {
  const normalized = text.replace(/\u0000/g, '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim()
  const chunks = []
  for (let start = 0; start < normalized.length; start += chunkSize - chunkOverlap) {
    const chunk = normalized.slice(start, start + chunkSize).trim()
    if (chunk) chunks.push(chunk)
    if (start + chunkSize >= normalized.length) break
  }
  return chunks
}

function embeddingsUrl() {
  return process.env.EMBEDDING_API_URL || (process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions').replace(/\/chat\/completions\/?$/, '/embeddings')
}

async function embed(texts) {
  if (!process.env.AI_API_KEY) throw new Error('AI_API_KEY is required to index and question documents.')
  const response = await fetch(embeddingsUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.AI_API_KEY}` },
    body: JSON.stringify({ model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small', input: texts }),
  })
  if (!response.ok) throw new Error('The embedding provider rejected the document.')
  const payload = await response.json()
  const values = (payload.data || []).sort((a, b) => a.index - b.index).map((item) => item.embedding)
  if (values.length !== texts.length) throw new Error('The embedding provider returned an incomplete response.')
  return values
}

async function upsertPinecone(records, namespace) {
  if (!process.env.PINECONE_API_KEY || !process.env.PINECONE_INDEX_HOST) return false
  const response = await fetch(`${process.env.PINECONE_INDEX_HOST.replace(/\/$/, '')}/vectors/upsert`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Api-Key': process.env.PINECONE_API_KEY },
    body: JSON.stringify({ namespace, vectors: records.map((record) => ({ id: String(record._id), values: record.embedding, metadata: { documentId: String(record.document), text: record.text, owner: namespace } })) }),
  })
  if (!response.ok) throw new Error('Pinecone rejected the document vectors.')
  return true
}

async function queryPinecone(vector, namespace, documentId) {
  if (!process.env.PINECONE_API_KEY || !process.env.PINECONE_INDEX_HOST) return null
  const filter = documentId ? { documentId: { $eq: String(documentId) } } : undefined
  const response = await fetch(`${process.env.PINECONE_INDEX_HOST.replace(/\/$/, '')}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Api-Key': process.env.PINECONE_API_KEY },
    body: JSON.stringify({ namespace, vector, topK: 6, includeMetadata: true, ...(filter ? { filter } : {}) }),
  })
  if (!response.ok) throw new Error('Pinecone query failed.')
  return (await response.json()).matches?.map((match) => ({ text: match.metadata?.text || '', score: match.score })) || []
}

function cosine(a, b) {
  let dot = 0; let left = 0; let right = 0
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) { dot += a[i] * b[i]; left += a[i] ** 2; right += b[i] ** 2 }
  return left && right ? dot / (Math.sqrt(left) * Math.sqrt(right)) : 0
}

async function retrieve(vector, owner, documentId) {
  const pinecone = await queryPinecone(vector, String(owner), documentId)
  if (pinecone) return pinecone
  if (process.env.MONGO_VECTOR_INDEX) {
    const pipeline = [{ $vectorSearch: { index: process.env.MONGO_VECTOR_INDEX, path: 'embedding', queryVector: vector, numCandidates: 50, limit: 6, filter: { owner } } }, { $project: { text: 1, score: { $meta: 'vectorSearchScore' } } }]
    if (documentId) pipeline[0].$vectorSearch.filter.document = documentId
    return DocumentChunk.aggregate(pipeline)
  }
  const chunks = await DocumentChunk.find({ owner, ...(documentId ? { document: documentId } : {}) }).select('text embedding').lean()
  return chunks.map((chunk) => ({ text: chunk.text, score: cosine(vector, chunk.embedding) })).sort((a, b) => b.score - a.score).slice(0, 6)
}

async function indexDocument(document, file) {
  const text = await extractText(file)
  const chunks = splitIntoChunks(text)
  if (!chunks.length) throw new Error('The document does not contain readable text.')
  const vectors = await embed(chunks)
  const records = await DocumentChunk.insertMany(chunks.map((chunk, index) => ({ document: document._id, owner: document.owner, text: chunk, embedding: vectors[index], chunkIndex: index })))
  await upsertPinecone(records, String(document.owner))
  return records.length
}

module.exports = { embed, indexDocument, retrieve }
