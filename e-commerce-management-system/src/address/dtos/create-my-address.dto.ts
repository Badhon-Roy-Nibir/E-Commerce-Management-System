import {
    IsBoolean,
    IsNotEmpty,
    IsString,
    Length
} from "class-validator";

export class CreateMyAddressDto {
    @IsString()
    @IsNotEmpty()
    city: string;

    @IsString()
    @IsNotEmpty()
    country: string;

    @IsString()
    @Length(11, 11)
    phone: string;

    @IsString()
    @IsNotEmpty()
    line1: string;

    @IsBoolean()
    isDefault: boolean;
}