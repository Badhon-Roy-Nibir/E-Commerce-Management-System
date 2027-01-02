
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
} from "class-validator";

export class UpdateMyProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;
}
