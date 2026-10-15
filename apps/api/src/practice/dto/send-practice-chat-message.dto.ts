import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class SendPracticeChatMessageDto {
  @ApiProperty({ maxLength: 3000 })
  @IsString()
  @MinLength(1)
  @MaxLength(3000)
  message!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  idempotencyKey!: string;
}
