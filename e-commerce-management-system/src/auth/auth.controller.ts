import { Body, Controller, Get, Post, UseGuards, Req } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegisterUserDto } from './dtos/register-user.dto.js';
import { LoginUserDto } from './dtos/login.dto.js';
import { JwtGuard } from './jwtGuard.guard.js';
import { ApiBearerAuth } from "@nestjs/swagger";

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("Register-user")
  register(@Body() user: RegisterUserDto){
    return this.authService.registerUser(user);
  }

  @Post("Login-user")
  login(@Body() user: LoginUserDto){
    return this.authService.loginUser(user);
  }

@Get("me")
@UseGuards(JwtGuard)
@ApiBearerAuth()
getMyProfile(@Req() req: any) {
    return this.authService.getMyProfile(req.user.id);
}
  


}
