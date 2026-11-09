import { error } from "node:console";
import * as QRCode from "qrcode";

export async function generateQRCodeBase64(text: string) {
    try{
        const base64Str = await QRCode.toDataURL(text, {
            errorCorrectionLevel: 'H',
            width: 300,
            margin: 2,
        });
        return base64Str;
    }catch(e){

        throw new Error(`生成二维码失败: ${e}`);
    }
}