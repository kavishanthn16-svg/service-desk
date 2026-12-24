import { IsEnum, IsInt, Min } from 'class-validator';

export enum RequestAction {
  TRIAGE = 'TRIAGE',
}

export class RequestStatusDto {
  @IsEnum(RequestAction)
  action!: RequestAction;

  @IsInt()
  @Min(1)
  version!: number;
}
