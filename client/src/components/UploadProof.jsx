// UploadProof.jsx

import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import '../styles/UploadProof.css';

const UploadProof = () => {
  const { id } = useParams(); // Order ID from URL
  const navigate = useNavigate();

  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    if (!file) {
      alert('⚠️ Please select a delivery proof image.');
      return;
    }

    const formData = new FormData();
    formData.append('proof', file);
    formData.append('note', note);

    try {
      setUploading(true);

      const response = await axios.post(
        `http://localhost:5000/api/agents/orders/${id}/proof`, // ✅ fixed URL here
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );

      if (response.status === 200) {
        alert('✅ Proof uploaded successfully!');
        navigate('/thank-you');
      } else {
        throw new Error('Upload failed');
      }
    } catch (err) {
      console.error('❌ Upload error:', err?.response?.data || err.message);
      alert(`❌ Failed to upload proof: ${err?.response?.data?.message || err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-proof-container">
      <h2>📤 Upload Delivery Proof</h2>

      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files[0])}
      />

      <textarea
        placeholder="Optional note for the customer"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="note-input"
      />

      <button
        className="upload-button"
        onClick={handleUpload}
        disabled={uploading}
      >
        {uploading ? 'Uploading...' : 'Submit Proof'}
      </button>
    </div>
  );
};

export default UploadProof;
