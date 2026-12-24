import { plainToInstance } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  validateSync,
} from 'class-validator';

class Environment {
  @IsIn(['development', 'test', 'production']) NODE_ENV = 'development';
  @IsInt() @Min(1) PORT = 3000;
  @IsUrl({ require_tld: false }) FRONTEND_URL = 'http://localhost:5173';
  @IsOptional() @IsString() DATABASE_URL?: string;
  @IsOptional() @IsString() JWT_SECRET?: string;
  @IsOptional() @IsString() JWT_EXPIRES_IN?: string;
  @IsOptional() @IsInt() @Min(1) AUTH_LOGIN_RATE_LIMIT_MAX?: number;
  @IsOptional() @IsInt() @Min(1000) AUTH_LOGIN_RATE_LIMIT_WINDOW_MS?: number;
  @IsBoolean() DEMO_MODE = false;
  @IsBoolean() DEMO_CLOCK_ENABLED = false;
}

export function validateEnvironment(config: Record<string, unknown>) {
  const environment = plainToInstance(Environment, {
    ...config,
    PORT: Number(config.PORT ?? 3000),
    AUTH_LOGIN_RATE_LIMIT_MAX: config.AUTH_LOGIN_RATE_LIMIT_MAX
      ? Number(config.AUTH_LOGIN_RATE_LIMIT_MAX)
      : undefined,
    AUTH_LOGIN_RATE_LIMIT_WINDOW_MS: config.AUTH_LOGIN_RATE_LIMIT_WINDOW_MS
      ? Number(config.AUTH_LOGIN_RATE_LIMIT_WINDOW_MS)
      : undefined,
    DEMO_MODE: config.DEMO_MODE === true || config.DEMO_MODE === 'true',
    DEMO_CLOCK_ENABLED: config.DEMO_CLOCK_ENABLED === true || config.DEMO_CLOCK_ENABLED === 'true',
  });
  const errors = validateSync(environment, { skipMissingProperties: false });
  if (errors.length > 0) throw new Error(`Invalid environment configuration: ${errors.toString()}`);
  return environment;
}
