const express = require('express')
const {
  createUser,
  deleteUser,
  getUserById,
  getUsers,
  updateUser,
} = require('../controllers/userController')

const { requireAuth, requireRole } = require('../middleware/auth')

const router = express.Router()

router.use(requireAuth)
router.use(requireRole('admin'))
router.route('/').post(createUser).get(getUsers)
router.route('/:id').get(getUserById).put(updateUser).delete(deleteUser)

module.exports = router