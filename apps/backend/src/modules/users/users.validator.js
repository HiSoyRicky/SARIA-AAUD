// users.validator.js

import {
  validateZod,
  z,
  zOptionalString,
  zOptionalInt,
  zRequiredInt,
} from '../../common/utils/zodValidation.js';
import { passwordSchema } from '../auth/auth.validator.js';

const userIdParamsSchema = z.object({
  id: zRequiredInt('ID de usuario inválido', { min: 1 }),
});

const createUserBodySchema = z.object({
  username: z
    .string({ required_error: 'El nombre de usuario es requerido' })
    .trim()
    .min(3, 'El usuario debe tener entre 3 y 30 caracteres')
    .max(30, 'El usuario debe tener entre 3 y 30 caracteres'),
  password: passwordSchema,
  nombre_completo: z
    .string({ required_error: 'El nombre completo es requerido' })
    .trim()
    .min(1, 'El nombre completo es requerido')
    .max(50, 'El nombre no puede superar 50 caracteres'),
  email: z
    .string({ required_error: 'El correo electrónico es requerido' })
    .trim()
    .email('El correo electrónico no es válido')
    .max(50, 'El correo no puede superar 50 caracteres'),
  id_rol: zRequiredInt('El rol es requerido', { min: 1 }),
  id_ubication: zOptionalInt('La ubicación no es válida', { min: 1, nullable: true }),
  id_department: zOptionalInt('El departamento no es válido', {
    min: 1,
    nullable: true,
    allowEmptyString: true,
  }),
  active: z.boolean().optional(),
});

const updateUserBodySchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'El usuario debe tener entre 3 y 30 caracteres')
    .max(30, 'El usuario debe tener entre 3 y 30 caracteres')
    .optional(),
  nombre_completo: z
    .string()
    .trim()
    .min(1, 'El nombre completo no puede estar vacío')
    .max(50, 'El nombre no puede superar 50 caracteres')
    .optional(),
  id_rol: zOptionalInt('El rol no es válido', { min: 1, allowEmptyString: false }),
  email: z
    .union([
      z.string().trim().max(50, 'El correo no puede superar 50 caracteres').refine(
        (value) => value === '' || z.string().email().safeParse(value).success,
        'El correo no es válido'
      ),
      z.null(),
    ])
    .optional(),
  id_ubication: zOptionalInt('La ubicación no es válida', { min: 1, nullable: true }),
  id_department: zOptionalInt('El departamento no es válido', {
    min: 1,
    nullable: true,
    allowEmptyString: true,
  }),
  active: z.boolean().optional(),
});

const updatePasswordBodySchema = z.object({
  newPassword: passwordSchema,
  requirePasswordChange: z.boolean().optional(),
}).strict();

const searchUsersQuerySchema = z.object({
  q: zOptionalString('Parámetro de búsqueda inválido'),
});

const validateUserId = validateZod({ params: userIdParamsSchema });
const validateCreateUser = validateZod({ body: createUserBodySchema });

const validateUpdateUser = validateZod({
  params: userIdParamsSchema,
  body: updateUserBodySchema,
});

const validateUpdatePassword = validateZod({
  params: userIdParamsSchema,
  body: updatePasswordBodySchema,
});

const validateSearchUsers = validateZod({ query: searchUsersQuerySchema });

export {
  validateCreateUser,
  validateSearchUsers,
  validateUpdatePassword,
  validateUpdateUser,
  validateUserId,
};
