import { z } from 'zod'

export const taskSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(80, 'Title must be 80 characters or fewer'),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(240, 'Description must be 240 characters or fewer'),
    status: z.enum(['To do', 'In progress', 'Done']),
    priority: z.enum(['Low', 'Medium', 'High']),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid due date'),
    assigneeEmail: z.union([
      z.literal(''),
      z.string().trim().toLowerCase().email('Enter a valid email address'),
    ]).optional(),
  })
  .strict()
