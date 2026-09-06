import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { PracticeMode, QuestionDifficulty } from '@prisma/client';

export class CreateQuestionDto {
  @ApiProperty({ minLength: 5, maxLength: 1000 })
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  prompt!: string;

  @ApiProperty({ example: 'behavioral' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  category!: string;

  @ApiPropertyOptional({ enum: QuestionDifficulty, default: QuestionDifficulty.MEDIUM })
  @IsOptional()
  @IsEnum(QuestionDifficulty)
  difficulty?: QuestionDifficulty;
}

export class CreateQuestionSetDto {
  @ApiProperty({ minLength: 2, maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  documentId?: string;

  @ApiProperty({ type: [CreateQuestionDto], minItems: 1, maxItems: 50 })
  @ValidateNested({ each: true })
  @Type(() => CreateQuestionDto)
  questions!: CreateQuestionDto[];

  @ApiPropertyOptional({ enum: PracticeMode, default: PracticeMode.INTERVIEW })
  @IsOptional()
  @IsEnum(PracticeMode)
  mode?: PracticeMode;

  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'vi' })
  @IsOptional()
  @IsString()
  @Matches(/^(vi|en)$/)
  language?: string;

  @ApiPropertyOptional({ minimum: 60, maximum: 7200, default: 900 })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(7200)
  durationSeconds?: number;
}

export class GenerateQuestionSetDto {
  @ApiProperty({ format: 'uuid' })
  @IsString()
  documentId!: string;

  @ApiProperty({ minLength: 2, maxLength: 160 })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 10, default: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  questionCount?: number;

  @ApiPropertyOptional({ enum: PracticeMode, default: PracticeMode.INTERVIEW })
  @IsOptional()
  @IsEnum(PracticeMode)
  mode?: PracticeMode;

  @ApiPropertyOptional({ enum: ['vi', 'en'], default: 'vi' })
  @IsOptional()
  @IsString()
  @Matches(/^(vi|en)$/)
  language?: string;

  @ApiPropertyOptional({ minimum: 60, maximum: 7200, default: 900 })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(7200)
  durationSeconds?: number;
}
