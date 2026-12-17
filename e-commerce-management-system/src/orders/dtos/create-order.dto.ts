import {
    IsArray,
    IsNotEmpty,
    IsNumber,
    IsString,
    IsPositive,
    ValidateNested,
    Min,
    ArrayNotEmpty,
    Max
} from "class-validator";

import { Type } from "class-transformer";
import { CreateOrderItemDto } from "../../orderitems/dtos/create-orderitem.dto.js";


export class CreateOrderDto {

    

    @IsNumber()
    @IsPositive()
    @Type(() => Number)
    shippingFee: number;

    @IsNumber()
    @IsNotEmpty({
            message: "Dicount mustbe (1-100)%"
        })
    @Min(0)
    @Max(100)
    @Type(() => Number)
    discount: number;

    @IsString()
    @IsNotEmpty()
    address: string;

    
    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({
        each: true
    })
    @Type(() => CreateOrderItemDto)
    orderItems: CreateOrderItemDto[];

    @IsNotEmpty({
        message: "userId cannot be empty"
    })
    @IsNumber()
    userId: number;
}