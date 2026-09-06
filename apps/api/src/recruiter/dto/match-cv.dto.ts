import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID } from 'class-validator';

export class MatchCvDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @IsString()
  documentId!: string;
}
