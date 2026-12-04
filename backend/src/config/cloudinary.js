import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'ladrkgr9',
  api_key: process.env.CLOUDINARY_API_KEY || '891635381565534',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'P56Ss2STIZJt1uxYze5zHg0hkKk'
});

export default cloudinary;
