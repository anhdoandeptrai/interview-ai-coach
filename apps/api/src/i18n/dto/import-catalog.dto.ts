import { IsObject, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ImportCatalogDto {
  @IsString()
  @MinLength(2)
  @MaxLength(12)
  @Matches(/^[a-z]{2,3}(?:-[A-Z]{2})?$/, { message: 'locale must look like en, vi or pt-BR' })
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsObject()
  entries!: Record<string, string>;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  sourceFile?: string;
}
