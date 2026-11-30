const express = require('express')
const {
  createTask,
  deleteTask,
  getTaskById,
  getTasks,
  updateTask,
} = require('../controllers/taskController')

const router = express.Router()

router.route('/').post(createTask).get(getTasks)
router.route('/:id').get(getTaskById).put(updateTask).delete(deleteTask)

module.exports = router