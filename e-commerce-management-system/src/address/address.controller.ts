import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards,  Req } from '@nestjs/common';
import { AddressService } from './address.service.js';
import { CreateAddressDto } from './dtos/create-address.dto.js';
import { UpdateAddressDto } from './dtos/update-address.dto.js';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtGuard } from '../auth/jwtGuard.guard.js';
import { RolesGuard } from '../auth/roles/roles/roles.guard.js';
import { Roles } from '../auth/roles/roles/roles.decorator.js';
import { CreateMyAddressDto } from './dtos/create-my-address.dto.js';


@ApiTags('address')
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)

@Controller('address')
export class AddressController {
  constructor(private readonly addressService: AddressService) {}

  @Roles("Customer", "Admin", "Manager")
  @Post("Create-address")
  createAddresss(@Body() add: CreateAddressDto): Promise<object>{
    return this.addressService.createAddress(add);

  }
  
 @Roles("Customer", "Admin", "Manager")
 @Patch("Update-address/:id")
  updateAddress(@Req() req: any,@Param('id', ParseIntPipe) id: number,@Body() add: UpdateAddressDto): Promise<object> {
    return this.addressService.updateAddress(id,add,req.user.id);
  }

  @Roles("Customer", "Admin", "Manager")
  @Delete("delete-address/:id")
  deleteAddress(@Param('id',ParseIntPipe) id: number): Promise<object>{
    return this.addressService.deleteAddress(id);

  }

  @Roles("Admin", "Manager")
  @Get('Get-AddressByUserID/:id')
  getAddressByUserId(@Param('id', ParseIntPipe)id: number): Promise<object>{
    return this.addressService.getAddressByUserId(id);
  }
  @Roles("Admin", "Manager")
  @Get('getAllAddress')
  getAllAddress(){
    return this.addressService.getAllAddress();
  }
  
  @Roles("Customer")
  @Patch('toggle/:id')
  toggleIsDefault(@Param('id', ParseIntPipe) id: number ){
    return this.addressService.toggleIsDefault(id);

  }
  
@Roles("Customer", "Admin", "Manager")
@Post("my-addresses")
createMyAddress(
    @Req() req: any,
    @Body() add: CreateMyAddressDto
) {
    const addressData: CreateAddressDto = {
        ...add,
        userId: req.user.id
    };

    return this.addressService.createAddress(addressData);
}

@Roles("Customer", "Admin", "Manager")
@Get("my-addresses")
getMyAddresses(@Req() req: any) {
    return this.addressService.getMyAddresses(req.user.id);
}

@Roles("Customer", "Admin", "Manager")
@Delete("my-addresses/:id")
deleteMyAddress(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number
) {
    return this.addressService.deleteMyAddress(
        req.user.id,
        id
    );
}
@Roles("Customer", "Admin", "Manager")
@Patch("my-addresses/:id/default")
setMyDefaultAddress(
  @Req() req: any,
  @Param('id', ParseIntPipe) id: number
) {
  return this.addressService.setMyDefaultAddress(
    req.user.id,
    id
  );
}
}
