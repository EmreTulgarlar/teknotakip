FROM node:20-alpine

# Çalışma dizinini oluştur
WORKDIR /app

# Önce bağımlılık dosyalarını kopyala
COPY package*.json ./

# Sadece üretim bağımlılıklarını yükle (Hızlı build)
RUN npm install --production

# Tüm uygulama kodlarını kopyala
COPY . .

# Port aç
EXPOSE 3000

# Uygulamayı başlat
CMD ["npm", "start"]
