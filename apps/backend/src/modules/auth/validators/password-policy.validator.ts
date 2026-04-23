import { BadRequestException } from '@nestjs/common';

interface PasswordPolicy {
  passwordMinLength: number;
  passwordRequireUpper: boolean;
  passwordRequireLower: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSpecial: boolean;
}

const DEFAULT_POLICY: PasswordPolicy = {
  passwordMinLength: 8,
  passwordRequireUpper: false,
  passwordRequireLower: false,
  passwordRequireNumber: false,
  passwordRequireSpecial: false,
};

export function validatePasswordAgainstPolicy(
  password: string,
  policy?: Partial<PasswordPolicy> | null,
): void {
  const p = { ...DEFAULT_POLICY, ...policy };
  const errors: string[] = [];

  if (password.length < p.passwordMinLength) {
    errors.push(`Password must be at least ${p.passwordMinLength} characters`);
  }
  if (p.passwordRequireUpper && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (p.passwordRequireLower && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (p.passwordRequireNumber && !/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (p.passwordRequireSpecial && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  if (errors.length > 0) {
    throw new BadRequestException(errors);
  }
}
