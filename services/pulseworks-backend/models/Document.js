const mongoose = require('mongoose')

const documentSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  filename: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  chunkCount: { type: Number, required: true, default: 0 },
  status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'processing' },
  error: { type: String, default: '' },
}, { timestamps: true })

const documentChunkSchema = new mongoose.Schema({
  document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
  chunkIndex: { type: Number, required: true },
}, { timestamps: true })

documentChunkSchema.index({ document: 1, chunkIndex: 1 }, { unique: true })

module.exports = {
  Document: mongoose.model('Document', documentSchema),
  DocumentChunk: mongoose.model('DocumentChunk', documentChunkSchema),
}
