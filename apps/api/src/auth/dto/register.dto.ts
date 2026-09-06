import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsOptional, IsString, MinLength, MaxLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'learner@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 6, example: '123456' })
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  password!: string;

  @ApiProperty({ minLength: 2, maxLength: 120, example: 'Nguyen Van A' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName!: string;

  @ApiProperty({ required: false, enum: ['LEARNER', 'RECRUITER'], default: 'LEARNER' })
  @IsOptional()
  @IsIn(['LEARNER', 'RECRUITER'])
  role?: 'LEARNER' | 'RECRUITER';
}
