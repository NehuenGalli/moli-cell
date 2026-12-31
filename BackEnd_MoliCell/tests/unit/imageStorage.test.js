const { Writable } = require('stream');

const mockUploadStream = jest.fn();
jest.mock('cloudinary', () => ({ v2: { config: jest.fn(), uploader: { upload_stream: mockUploadStream } } }));

const { subirImagen } = require('../../src/adapters/imageStorage');

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const URL_OK = 'https://res.cloudinary.com/test/foto.webp';
const responder = (error, result) => (options, callback) => new Writable({
    write(chunk, encoding, done) { done(); },
    final(done) { done(); callback(error, result); }
});
const efectos = (call) => call[0].transformation.map((t) => t.effect).filter(Boolean);

describe('subida de imágenes a Cloudinary', () => {
    const envOriginal = { ...process.env };
    beforeEach(() => {
        mockUploadStream.mockReset();
        Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'test', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' });
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(global, 'setTimeout').mockImplementation((fn) => { setImmediate(fn); return 0; });
    });
    afterEach(() => { jest.restoreAllMocks(); process.env = { ...envOriginal }; });

    it('sólo quita el fondo cuando se pide', async () => {
        mockUploadStream.mockImplementation(responder(null, { secure_url: URL_OK }));
        await expect(subirImagen(jpeg, 'image/jpeg')).resolves.toBe(URL_OK);
        await expect(subirImagen(jpeg, 'image/jpeg', { quitarFondo: true })).resolves.toBe(URL_OK);
        expect(efectos(mockUploadStream.mock.calls[0])).toEqual([]);
        expect(efectos(mockUploadStream.mock.calls[1])).toEqual(['background_removal', 'trim']);
    });

    it('reintenta con el mismo public_id mientras Cloudinary está procesando', async () => {
        mockUploadStream
            .mockImplementationOnce(responder({ http_code: 420, message: 'pending' }))
            .mockImplementationOnce(responder(null, { secure_url: URL_OK }));
        await expect(subirImagen(jpeg, 'image/jpeg', { quitarFondo: true })).resolves.toBe(URL_OK);
        const ids = mockUploadStream.mock.calls.map(([options]) => options.public_id);
        expect(ids[0]).toBeTruthy();
        expect(ids[1]).toBe(ids[0]);
    });

    it('informa 502 si no se puede quitar el fondo, sin reintentar para siempre', async () => {
        mockUploadStream.mockImplementation(responder({ http_code: 420, message: 'pending' }));
        await expect(subirImagen(jpeg, 'image/jpeg', { quitarFondo: true })).rejects.toMatchObject({ status: 502 });
        expect(mockUploadStream).toHaveBeenCalledTimes(5);
        mockUploadStream.mockReset().mockImplementation(responder({ http_code: 400, message: 'bad' }));
        await expect(subirImagen(jpeg, 'image/jpeg', { quitarFondo: true })).rejects.toMatchObject({ status: 502 });
        expect(mockUploadStream).toHaveBeenCalledTimes(1);
    });
});
