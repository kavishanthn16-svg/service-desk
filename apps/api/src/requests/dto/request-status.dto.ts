import { IsEnum, IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export enum RequestAction {
  TRIAGE = 'TRIAGE',
  ASSIGN = 'ASSIGN',
  REASSIGN = 'REASSIGN',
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
}
