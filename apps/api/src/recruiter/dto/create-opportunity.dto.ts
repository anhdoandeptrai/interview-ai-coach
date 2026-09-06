import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateOpportunityDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({ example: 'Frontend Developer Intern' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiProperty({ example: 'Build accessible React experiences with our product team.' })
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  description!: string;

  @ApiProperty({ required: false, example: 'Ho Chi Minh City' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @ApiProperty({ required: false, example: 'HYBRID' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  workplace?: string;

  @ApiProperty({ type: [String], required: false, example: ['JavaScript', 'React'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredSkills?: string[];

  @ApiProperty({ type: [String], required: false, example: ['Presentation', 'English'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredSkills?: string[];

  @ApiProperty({ required: false, example: 70, description: 'Maximum CV match points for required skills. All three weights must total 100.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  requiredWeight?: number;

  @ApiProperty({ required: false, example: 20, description: 'Maximum CV match points for preferred skills. All three weights must total 100.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  preferredWeight?: number;

  @ApiProperty({ required: false, example: 10, description: 'Maximum CV match points for role context. All three weights must total 100.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  contextWeight?: number;

  @ApiProperty({ required: false, example: 60, description: 'Minimum score required to invite the learner to an interview.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  matchThreshold?: number;
}
