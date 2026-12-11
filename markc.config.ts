export default {
  site: {
    title: "从零开始的 AI Infra",
    brand: "从零开始的 AI Infra",
    favicon: "assets/favicon.svg",
    githubRepo: "Qi-Zhan/ai-infra-from-zero-notes",
    index: "list",
    lang: "zh-CN",
  },
  docs: [
    {
      title: "Part I · 基础篇",
      docs: [
        "01. 从零开始的 AI Infra：大模型架构与训练.md",
        "02. 从零开始的 AI Infra：算子基础与 GPU 架构.md",
        "03. 从零开始的 AI Infra：融合算子与 FlashAttention.md",
        "04. 从零开始的 AI Infra：分布式与并行训练.md",
        "05. 从零开始的 AI Infra：高性能推理引擎.md",
        "06. 从零开始的 AI Infra：强化学习后训练系统.md",
        "07. 从零开始的 AI Infra：Agent 系统.md",
      ],
    },
    {
      title: "Part II · 进阶篇",
      docs: [
        "08. 从零开始的 AI Infra：MoE 时代.md",
        "09. 从零开始的 AI Infra：现代大模型架构.md",
      ],
    },
  ],
  bib: "references.bib",
  assets: "assets",
  repos: {
    infra: "./ai-infra-from-zero-to-hero",
  },
};
