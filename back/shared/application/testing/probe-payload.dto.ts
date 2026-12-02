import { IsInt, IsString, Min } from 'class-validator';

export class ProbePayloadDto {
  @IsString()
  readonly label!: string;

  @IsInt()
  @Min(1)
  readonly quantity!: number;
}
