import { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { AdminLog, User, generateMatrimonyId } from '../models';
import { hashPassword } from '../services/auth.service';
import { SafeUserDTO, toSafeUserDTO } from '../utils/dto';

/**
 * Secure one-time SUPER_ADMIN provisioning.
 * Refuses execution if a SUPER_ADMIN already exists.
 */
export async function provisionSuperAdmin(input: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  gender: 'MALE' | 'FEMALE';
}): Promise<SafeUserDTO> {
  const existingSuperAdmin = await User.findOne({ role: 'SUPER_ADMIN', isDeleted: false }).lean();
  if (existingSuperAdmin) {
    throw new AppError('SUPER_ADMIN already provisioned. One-time setup is locked.', 409);
  }

  const matrimonyId = await generateMatrimonyId();
  const passwordHash = await hashPassword(input.password);

  const admin = await User.create({
    matrimonyId,
    fullName: input.fullName,
    email: input.email.toLowerCase(),
    mobile: input.mobile,
    passwordHash,
    role: 'SUPER_ADMIN',
    gender: input.gender,
    isEmailVerified: true,
    isMobileVerified: true,
    registrationCompleted: true,
    registrationStep: 7,
  });

  await AdminLog.create({
    adminId: admin._id as Types.ObjectId,
    action: 'PROVISION_SUPER_ADMIN',
    targetType: 'SYSTEM',
    targetId: String(admin._id),
    details: { matrimonyId: admin.matrimonyId },
  });

  return toSafeUserDTO(admin);
}

// CLI execution entrypoint:
// SUPER_ADMIN_EMAIL=... SUPER_ADMIN_MOBILE=... SUPER_ADMIN_PASSWORD=... npx tsx src/scripts/provisionSuperAdmin.ts
async function runCli() {
  const email = process.env.SUPER_ADMIN_EMAIL;
  const mobile = process.env.SUPER_ADMIN_MOBILE;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const fullName = process.env.SUPER_ADMIN_NAME ?? 'Super Admin';
  const gender = (process.env.SUPER_ADMIN_GENDER as 'MALE' | 'FEMALE') ?? 'MALE';

  if (!email || !mobile || !password) {
    console.error(
      'Missing required environment variables: SUPER_ADMIN_EMAIL, SUPER_ADMIN_MOBILE, SUPER_ADMIN_PASSWORD',
    );
    process.exit(1);
  }

  await connectDatabase();
  try {
    const created = await provisionSuperAdmin({ fullName, email, mobile, password, gender });
    console.info(`SUPER_ADMIN provisioned successfully: ${created.matrimonyId}`);
  } finally {
    await disconnectDatabase();
  }
}

if (require.main === module) {
  void runCli().catch((err) => {
    console.error('Provisioning failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
