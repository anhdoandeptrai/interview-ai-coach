import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDefined, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

export class CoachingVoiceMetricsDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 240, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(240)
  speakingRateWpm?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 1, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  pauseRatio?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 1, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  fillerRate?: number | null;
}

export class CoachingNonVerbalMetricsDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 1, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  eyeContactRatio?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 1, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  headPoseStability?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 1, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  expressionRange?: number | null;
}

export class FacialExpressionDistributionDto {
  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  angry!: number;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  disgust!: number;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  fear!: number;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  happy!: number;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  sad!: number;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  surprise!: number;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  neutral!: number;
}

export class FacialExpressionSummaryDto {
  @ApiProperty({ type: FacialExpressionDistributionDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => FacialExpressionDistributionDto)
  distribution!: FacialExpressionDistributionDto;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  sampleCount!: number;

  @ApiProperty({ minimum: 0.55, maximum: 1 })
  @IsNumber()
  @Min(0.55)
  @Max(1)
  meanConfidence!: number;

  @ApiProperty({ example: 'fer-fer2013-quantized.v1', maxLength: 64 })
  @IsString()
  @MaxLength(64)
  @Matches(/^fer-fer2013-quantized\.v1$/)
  modelVersion!: string;
}

export class SaveCoachingSummaryDto {
  @ApiProperty({ minLength: 16, maxLength: 128 })
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  idempotencyKey!: string;

  @ApiProperty({ example: 'realtime-coaching.v1', maxLength: 64 })
  @IsString()
  @MaxLength(64)
  featureSetVersion!: string;

  @ApiProperty({ example: 'on-device-coaching.v1', maxLength: 64 })
  @IsString()
  @MaxLength(64)
  modelVersion!: string;

  @ApiProperty({ minimum: 1000, maximum: 7200000 })
  @IsInt()
  @Min(1000)
  @Max(7200000)
  durationMs!: number;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  framesAnalyzed!: number;

  @ApiProperty({ minimum: 0, maximum: 1 })
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence!: number;

  @ApiPropertyOptional({ type: CoachingVoiceMetricsDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => CoachingVoiceMetricsDto)
  voice?: CoachingVoiceMetricsDto | null;

  @ApiPropertyOptional({ type: CoachingNonVerbalMetricsDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => CoachingNonVerbalMetricsDto)
  nonVerbal?: CoachingNonVerbalMetricsDto | null;

  @ApiPropertyOptional({ type: FacialExpressionSummaryDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => FacialExpressionSummaryDto)
  facialExpressions?: FacialExpressionSummaryDto | null;
}
