import { plainToInstance } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUrl, Min, validateSync } from 'class-validator';

class Environment {
  @IsIn(['development', 'test', 'production']) NODE_ENV = 'development';
  @IsInt() @Min(1) PORT = 3000;
  @IsUrl({ require_tld: false }) FRONTEND_URL = 'http://localhost:5173';
  @IsOptional() @IsString() DATABASE_URL?: string;
}

export function validateEnvironment(config: Record<string, unknown>) {
  const environment = plainToInstance(Environment, {
    ...config,
    PORT: Number(config.PORT ?? 3000),
  });
  const errors = validateSync(environment, { skipMissingProperties: false });
  if (errors.length > 0) throw new Error(`Invalid environment configuration: ${errors.toString()}`);
  return environment;
}
