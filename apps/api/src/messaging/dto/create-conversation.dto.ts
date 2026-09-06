import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class CreateConversationDto {
  @ApiProperty({ required: false, description: 'Application context for a recruiter/learner conversation' })
  @IsOptional()
  @IsUUID()
  applicationId?: string;

  @ApiProperty({ required: false, description: 'Learner id for a recruiter-initiated direct conversation' })
  @IsOptional()
  @IsUUID()
  participantId?: string;
}
