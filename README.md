# Fodo Chatbot UI

A React (Vite) interface for Fodo Salon, which includes:

- **Customer login screen** — Makes a `POST /api/customer/v1/login` request and stores the token in `localStorage`.
- **Restaurant dashboard page** with a professional/editable design.
- **Chatbot interface in the form of a phone** that makes a `POST /api/customer/v1/ai/chat` request with the token (Bearer).

## Running
