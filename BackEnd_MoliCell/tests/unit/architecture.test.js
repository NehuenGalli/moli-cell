const fs = require('node:fs');
const path = require('node:path');

describe('límites de capas', () => {
    for (const layer of ['services', 'domain']) {
        const folder = path.join(__dirname, '../../src', layer);
        test.each(fs.readdirSync(folder).filter((file) => file.endsWith('.js')))(`${layer}/%s no depende de transporte o persistencia`, (file) => {
            const source = fs.readFileSync(path.join(folder, file), 'utf8');
            expect(source).not.toMatch(/require\(['"](?:pg|express|bcrypt|jsonwebtoken|cloudinary|.*(?:config\/db|repositories|adapters|controllers|routes|container))/);
            expect(source).not.toMatch(/\.query\s*\(|\.connect\s*\(|\b(?:SELECT|INSERT INTO|UPDATE \w+ SET|DELETE FROM|BEGIN|COMMIT|ROLLBACK)\b/);
        });
    }

    test.each(fs.readdirSync(path.join(__dirname, '../../src/repositories')).filter((file) => file.endsWith('.repository.js')))('%s devuelve datos sin DTOs ni dependencias HTTP', (file) => {
        const source = fs.readFileSync(path.join(__dirname, '../../src/repositories', file), 'utf8');
        expect(source).not.toMatch(/require\(['"].*(?:dtos|services|controllers|express)/);
    });
});
