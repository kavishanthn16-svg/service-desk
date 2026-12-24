import { IsEnum, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export enum RequestAction {
  TRIAGE = 'TRIAGE',
  ASSIGN = 'ASSIGN',
  REASSIGN = 'REASSIGN',
  PROGRESS = 'PROGRESS',
  RESOLVE = 'RESOLVE',
  CLOSE = 'CLOSE',
}

export class RequestStatusDto {
  @IsEnum(RequestAction)
  action!: RequestAction;

  @IsInt()
  @Min(1)
  version!: number;

  @IsOptional()
  @IsUUID()
  technicianId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  note?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  resolutionNotes?: string;
}
