import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateOpportunityDto {
  @ApiPropertyOptional({ example: 'Senior Frontend Developer' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional({ example: 'Build accessible React experiences with our product team.' })
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @ApiPropertyOptional({ example: 'HYBRID' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  workplace?: string;

  @ApiPropertyOptional({ type: [String], example: ['TypeScript', 'React'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredSkills?: string[];

  @ApiPropertyOptional({ type: [String], example: ['English', 'Presentation'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredSkills?: string[];

  @ApiPropertyOptional({ example: 70, description: 'All three weights must total 100.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  requiredWeight?: number;

  @ApiPropertyOptional({ example: 20, description: 'All three weights must total 100.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  preferredWeight?: number;

  @ApiPropertyOptional({ example: 10, description: 'All three weights must total 100.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  contextWeight?: number;

  @ApiPropertyOptional({ example: 60 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  matchThreshold?: number;
}
