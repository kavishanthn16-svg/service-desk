import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateLocationDto {
  @IsString() @MinLength(1) @MaxLength(120) label!: string;
  @IsString() @MinLength(1) @MaxLength(2000) address!: string;
  @IsString() @MinLength(1) @MaxLength(160) contactName!: string;
  @IsString() @MinLength(1) @MaxLength(320) contactEmail!: string;
  @IsString() @MinLength(1) @MaxLength(32) contactPhone!: string;
}
