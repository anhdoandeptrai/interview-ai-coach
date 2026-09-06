import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class StartSessionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  questionSetId!: string;
}
