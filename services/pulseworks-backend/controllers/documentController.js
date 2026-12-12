const { Document } = require('../models/Document')
const asyncHandler = require('../middleware/asyncHandler')
const { badRequest, readString, validateObjectId } = require('../utils/validation')
const { embed, indexDocument, retrieve } = require('../services/documentQaService')

const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest('A document file is required.')
  const document = await Document.create({ owner: req.user._id, filename: req.file.originalname, mimeType: req.file.mimetype, size: req.file.size })
  try {
    const chunkCount = await indexDocument(document, req.file)
    document.chunkCount = chunkCount
    document.status = 'ready'
    await document.save()
  } catch (error) {
    document.status = 'failed'
    document.error = error.message.slice(0, 500)
    await document.save()
    throw error
  }
  return res.status(201).json({ success: true, data: { id: document._id, filename: document.filename, mimeType: document.mimeType, size: document.size, chunkCount: document.chunkCount, status: document.status, createdAt: document.createdAt } })
})

const listDocuments = asyncHandler(async (req, res) => {
  const documents = await Document.find({ owner: req.user._id }).select('filename mimeType size chunkCount status createdAt').sort({ createdAt: -1 }).lean()
  return res.json({ success: true, data: documents.map((document) => ({ ...document, id: document._id })) })
})

const askDocument = asyncHandler(async (req, res) => {
  const question = readString(req.body, 'question', { required: true, minLength: 2, maxLength: 1000 })
  const documentId = req.body.documentId ? validateObjectId(req.body.documentId, 'documentId') : undefined
  if (documentId) {
    const document = await Document.findOne({ _id: documentId, owner: req.user._id, status: 'ready' })
    if (!document) throw badRequest('That document is not available.')
  }
  const [questionVector] = await embed([question])
  const sources = await retrieve(questionVector, req.user._id, documentId)
  if (!sources.length || sources[0].score < Number(process.env.DOCUMENT_MIN_SCORE || 0.15)) {
    return res.json({ success: true, data: { answer: 'I could not find that information in the attached documents.', sources: [] } })
  }
  const context = sources.map((source, index) => `[Source ${index + 1}]\n${source.text}`).join('\n\n')
  const response = await fetch(process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.AI_API_KEY}` }, body: JSON.stringify({ model: process.env.AI_MODEL || 'gpt-4o-mini', temperature: 0.1, max_tokens: 700, messages: [{ role: 'system', content: 'Answer only from the supplied document excerpts. If the answer is not present, say you cannot find it. Cite sources inline as [Source 1], [Source 2].' }, { role: 'user', content: `Document excerpts:\n${context}\n\nQuestion: ${question}` }] }) })
  if (!response.ok) throw new Error('The AI provider could not answer the document question.')
  const payload = await response.json()
  const answer = payload?.choices?.[0]?.message?.content?.trim()
  if (!answer) throw new Error('The AI provider returned an empty document answer.')
  return res.json({ success: true, data: { answer, sources: sources.map((source, index) => ({ index: index + 1, score: source.score, preview: source.text.slice(0, 240) })) } })
})

module.exports = { askDocument, listDocuments, uploadDocument }
