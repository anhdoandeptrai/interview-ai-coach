import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, IsString, Max, MaxLength, Min, MinLength, Matches } from 'class-validator';
import { MediaModality } from '@prisma/client';

export class CreateMediaUploadDto {
  @ApiProperty({ enum: MediaModality })
  @IsEnum(MediaModality)
  modality!: MediaModality;

  @ApiProperty({ example: 'video/mp4' })
  @IsString()
  @Matches(/^(audio|video)\/[a-z0-9.+-]+$/i)
  mime!: string;

  @ApiProperty({ minimum: 1, maximum: 104857600 })
  @IsInt()
  @Min(1)
  @Max(100 * 1024 * 1024)
  size!: number;

  @ApiProperty({ example: 'media-consent.v1' })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  consentVersion!: string;

  @ApiProperty({ default: false })
  @IsBoolean()
  retainRawMedia = false;
}
