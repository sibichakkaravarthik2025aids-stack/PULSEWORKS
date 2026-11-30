const express = require('express')
const {
  createUser,
  deleteUser,
  getUserById,
  getUsers,
  updateUser,
} = require('../controllers/userController')

const router = express.Router()

router.route('/').post(createUser).get(getUsers)
router.route('/:id').get(getUserById).put(updateUser).delete(deleteUser)

module.exports = router