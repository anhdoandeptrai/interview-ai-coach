import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdateSettingsDto {
  @ApiPropertyOptional({ enum: ['system', 'light', 'dark'] })
  @IsOptional()
  @IsIn(['system', 'light', 'dark'])
  theme?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  notificationsEnabled?: boolean;

  @ApiPropertyOptional({ minimum: 60, maximum: 3600, example: 900 })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(3600)
  defaultDurationSeconds?: number;

  @ApiPropertyOptional({ description: 'Show email on the public leaderboard profile' })
  @IsOptional()
  @IsBoolean()
  publicEmail?: boolean;

  @ApiPropertyOptional({ description: 'Show bio on the public leaderboard profile' })
  @IsOptional()
  @IsBoolean()
  publicBio?: boolean;

  @ApiPropertyOptional({ description: 'Show the latest ready CV on the public leaderboard profile' })
  @IsOptional()
  @IsBoolean()
  publicCv?: boolean;

  @ApiPropertyOptional({ description: 'Allow recruiters to start application conversations' })
  @IsOptional()
  @IsBoolean()
  allowRecruiterMessages?: boolean;

  @ApiPropertyOptional({ description: 'Opt in to anonymized practice data being used for AI research and training' })
  @IsOptional()
  @IsBoolean()
  researchDataConsent?: boolean;

  @ApiPropertyOptional({ description: 'Allow approved CV and practice text to be sent to the configured external AI provider for learner-requested coaching features' })
  @IsOptional()
  @IsBoolean()
  geminiTextConsent?: boolean;

  @ApiPropertyOptional({ description: 'Allow local on-device face direction, head pose and expression variation signals to contribute to practice and readiness scores' })
  @IsOptional()
  @IsBoolean()
  facialScoringConsent?: boolean;
}
