// auth.repository.js

import { prisma } from '../../config/prisma.js';

export const findRoleById = async (id) => {
  return prisma.roles.findUnique({
    where: { id: Number(id) },
    select: { id: true },
  });
};

export const findUserByUsername = async (username) => {
  return prisma.users.findFirst({
    where: { username },
    select: { id: true },
  });
};

export const createUser = async (data) => {
  return prisma.users.create({
    data,
    select: {
      id: true,
      username: true,
      nombre_completo: true,
      id_rol: true,
      active: true,
    },
  });
};

export const findActiveUserWithRoleByUsername = async (username) => {
  return prisma.users.findFirst({
    where: {
      username,
      active: true,
    },
    include: {
      roles: true,
    },
  });
};

export const findActiveUserWithRoleById = async (id) => {
  return prisma.users.findFirst({
    where: { id: Number(id), active: true },
    include: { roles: true },
  });
};

export const updatePassword = async (id, password) => {
  return prisma.users.update({
    where: { id: Number(id) },
    data: { password, must_change_password: false },
    include: { roles: true },
  });
};
