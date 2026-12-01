const express = require('express')
const {
  addTaskAttachment,
  createTask,
  deleteTask,
  getTaskById,
  getTasks,
  updateTask,
} = require('../controllers/taskController')
const { uploadTaskImage, validateImageContent } = require('../middleware/taskImageUpload')

const router = express.Router()

router.route('/').post(createTask).get(getTasks)
router.post('/:id/attachments', uploadTaskImage, validateImageContent, addTaskAttachment)
router.route('/:id').get(getTaskById).put(updateTask).delete(deleteTask)

module.exports = router