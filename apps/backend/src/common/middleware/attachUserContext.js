// attachUserContext.js

import { activityContext, prisma } from '../../config/prisma.js';
import { logger } from '../logger.js';

const attachUserContext = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'No autenticado' });

    const user = await prisma.users.findUnique({
      where: { id: Number(userId) },
      select: {
        id: true,
        id_department: true,
        id_ubication: true,
        roles: { select: { name: true } },
      },
    });

    const store = {
      userId: req.user?.id ?? null,
      ipAddress: req.ip ?? req.headers['x-forwarded-for'] ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    };

    if (!user) return res.status(401).json({ message: 'Usuario no válido' });

    req.ctx = {
      userId: user.id,
      deptId: user.id_department ?? null,
      ubicationId: user.id_ubication ?? null,
      roleName: user.roles?.name ?? req.user?.role_name ?? null,
    };

    activityContext.run(store, () => next());
  } catch (e) {
    logger.error(
      { errorName: e?.name || 'Error', errorCode: e?.code || null },
      'No se pudo cargar el contexto del usuario'
    );
    return res.status(500).json({ message: 'Error cargando contexto de usuario' });
  }
};

export default attachUserContext;
