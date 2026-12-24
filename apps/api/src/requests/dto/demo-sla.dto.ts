import { IsIn, IsOptional, IsUUID } from 'class-validator';

export class DemoSlaDto {
  @IsOptional() @IsUUID() requestId?: string;
  @IsIn(['before', 'at', 'after', 'reset']) position!: 'before' | 'at' | 'after' | 'reset';
}
