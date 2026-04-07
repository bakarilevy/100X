FROM node:20-alpine
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy source
COPY . .

# Expose the backend port (adjust if different)
EXPOSE 3030

# Start the backend server
CMD ["node", "server.js"]