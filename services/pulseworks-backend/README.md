# PulseWorks backend

## Task image attachments

Configure `MONGO_URI`, `FRONTEND_URL`, and the three Cloudinary settings from `.env.example` in the backend environment. Cloudinary credentials must remain server-side.

Send `POST /api/tasks/:id/attachments` as `multipart/form-data` with one file field named `image`. JPEG, PNG, GIF, and WebP files are accepted up to 5 MiB. The API checks the image signature, uploads it to Cloudinary over HTTPS, and appends the Cloudinary HTTPS URL to the task's `attachments` array in MongoDB.