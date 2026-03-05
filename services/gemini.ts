/// <reference types="vite/client" />
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Exam, CorrectionResult } from "../types";

// 1. Configuração da Chave
const genAI = new GoogleGenerativeAI(import.meta.env.VITE_API_KEY || "");

// 2. Modelo Escolhido (Baseado na sua lista confirmada)
const MODEL_NAME = "gemini-2.5-flash"; 

// No arquivo src/services/gemini.ts

export const generateExamWithAI = async (params: any): Promise<Exam> => {
  console.log(`🚀 Gerando prova com ${MODEL_NAME}...`);

  try {
    const model = genAI.getGenerativeModel({ 
      model: MODEL_NAME,
      generationConfig: { responseMimeType: "application/json" }
    });

    // --- LÓGICA NOVA PARA O TIPO DE QUESTÃO ---
    let typeInstruction = "";
    if (params.questionType === 'multiple') {
      typeInstruction = "TODAS as questões devem ser obrigatoriamente de múltipla escolha (type: 'multiple') com 4 ou 5 alternativas.";
    } else if (params.questionType === 'open') {
      typeInstruction = "TODAS as questões devem ser dissertativas ou de cálculo (type: 'open'). O campo 'options' deve ser uma lista vazia []. O aluno deve escrever ou calcular a resposta.";
    } else {
      typeInstruction = "As questões podem ser mistas. Se for conceitual, use 'multiple'. Se exigir cálculo ou explicação, use 'open'.";
    }
    // -------------------------------------------

    const prompt = `Crie uma prova acadêmica sobre "${params.topic}" (Disciplina: ${params.subject}, Nível: ${params.grade}).
    Dificuldade: ${params.difficulty}. Quantidade: ${params.count} questões.
    
    REGRA DE TIPO: ${typeInstruction}
    
    ${params.modelReference ? `Estilo de referência: ${params.modelReference}` : ''}

    RESPOSTA OBRIGATÓRIA EM JSON com esta estrutura:
    {
      "title": "Título Criativo da Prova",
      "subject": "${params.subject}",
      "grade": "${params.grade}",
      "instructions": "Instruções gerais...",
      "questions": [
        {
          "id": "1",
          "type": "multiple", // ou "open" se for cálculo
          "question": "Enunciado...",
          "weight": 1.0,
          "options": ["A", "B", "C", "D"], // VAZIO [] se for tipo 'open'
          "correctAnswer": "Resposta Correta"
        }
      ]
    }`;

    // Adiciona o PDF se houver
    const parts: any[] = [{ text: prompt }];
    if (params.pdfData) {
      parts.push({ inlineData: { data: params.pdfData, mimeType: "application/pdf" } });
    }

    const result = await model.generateContent(parts);
    const text = result.response.text();
    
    const data = JSON.parse(text);
    
    return {
      ...data,
      id: Math.random().toString(36).substr(2, 9),
      date: new Date().toLocaleDateString('pt-BR'),
      schoolName: "Escola Modelo",
      teacherName: "Professor"
    };

  } catch (error) {
    console.error("Erro na geração:", error);
    throw error;
  }
};

export const correctExamWithAI = async (exam: Exam, studentAnswers: string): Promise<CorrectionResult> => {
  try {
    const model = genAI.getGenerativeModel({ 
      model: MODEL_NAME,
      generationConfig: { responseMimeType: "application/json" }
    });

    const prompt = `Atue como corretor.
    Gabarito: ${JSON.stringify(exam.questions.map(q => ({q: q.question, a: q.correctAnswer})))}
    Respostas do Aluno: ${studentAnswers}
    
    Retorne JSON:
    { 
      "score": 0, 
      "maxScore": 10, 
      "feedback": "Comentário geral", 
      "detailedCorrection": [
        { "questionIndex": 0, "isCorrect": true, "studentAnswer": "...", "correctAnswer": "...", "comment": "..." }
      ] 
    }`;

    const result = await model.generateContent(prompt);
    return JSON.parse(result.response.text());
  } catch (error) {
    console.error("Erro na correção:", error);
    throw error;
  }
};