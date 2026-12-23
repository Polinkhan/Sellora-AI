import {
  BadRequestException,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SkipThrottle } from '@nestjs/throttler';
import { MAX_UPLOAD_BYTES } from '@sellora/shared';
import type { Response } from 'express';
import { AuthModule } from '../auth/auth.module';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { MediaService } from './media.service';
import { config } from '../config';
import { LocalMediaStorage, MediaStorage, S3MediaStorage, mediaDir } from './storage';

@Controller('shops/:shopId/media')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  upload(@ShopId() shopId: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException({ error: 'no_file', message: 'Choose a photo to upload.' });
    return this.media.upload(shopId, file.buffer);
  }
}

/** Serves images from local disk. With a bucket, its own address does this. Names are random and never reused, so they cache forever. */
@Controller('media')
@SkipThrottle()
export class MediaFilesController {
  @Get(':shopId/:file')
  file(@Param('shopId') shopId: string, @Param('file') file: string, @Res() res: Response) {
    if (!/^[a-z0-9]+$/.test(shopId) || !/^[a-f0-9]{24}(_s)?\.jpg$/.test(file)) throw new NotFoundException();
    res.sendFile(`${shopId}/${file}`, { root: mediaDir(), maxAge: '1y', immutable: true }, (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: 'not_found' });
    });
  }
}

@Module({
  imports: [AuthModule],
  controllers: [MediaController, MediaFilesController],
  providers: [MediaService, { provide: MediaStorage, useFactory: () => (config().MEDIA_STORAGE === 's3' ? new S3MediaStorage() : new LocalMediaStorage()) }],
  exports: [MediaService],
})
export class MediaModule {}
