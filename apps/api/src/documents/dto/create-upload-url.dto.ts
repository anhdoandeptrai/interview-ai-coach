import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsString, Max, Min, MaxLength, Matches } from 'class-validator';
import { DocumentKind } from '@prisma/client';

export class CreateUploadUrlDto {
  @ApiProperty({ enum: DocumentKind })
  @IsEnum(DocumentKind)
  kind!: DocumentKind;

  @ApiProperty({ example: 'candidate-cv.pdf' })
  @IsString()
  @MaxLength(255)
  @Matches(/^[^/\\]+$/)
  filename!: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString()
  @Matches(/^application\/(pdf)$/)
  mime!: string;

  @ApiProperty({ minimum: 1, maximum: 20971520, example: 245760 })
  @IsInt()
  @Min(1)
  @Max(20 * 1024 * 1024)
  size!: number;
}
