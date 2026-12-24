import { Priority } from '@prisma/client';
import { IsEnum, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateRequestDto {
  @IsUUID() customerId!: string;
  @IsUUID() locationId!: string;
  @IsEnum(Priority) priority!: Priority;
  @IsString() @MinLength(1) @MaxLength(120) category!: string;
  @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @IsString() @MinLength(1) @MaxLength(10000) description!: string;
  @IsUUID() clientRequestId!: string;
}
