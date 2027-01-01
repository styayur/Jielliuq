# One DGX Spark · Jielliuq 0.3.0

This Compose adaptation follows NVIDIA’s single-device 64 GB GB10 recipe for Qwen3.8 27B NVFP4. It pairs the ARM64 vLLM v0.28.0 image with the main and DFlash draft checkpoints, FP8 KV cache and the recipe’s scheduler flags. The Web service is reachable over loopback; Agent and vLLM communicate on the private Compose network. GPU inference stays on one device. [NVIDIA single-device Playbook](https://build.nvidia.com/spark/vllm/intermediate) · [NVIDIA launch recipe](https://github.com/NVIDIA/dgx-spark-playbooks/blob/main/nvidia/playbook-vllm/assets/sync-vllm-spark-64gb-qwen38-27b.sh)

## Install

Use DGX OS on ARM64 with an NVIDIA GB10, accessible NVIDIA Container Toolkit GPU, Docker Engine, a Compose plugin supporting `gpus: all`, Python 3.9+, curl 7.76 or later, sufficient unified memory and disk for both weights and caches. Allow time for registry downloads and first compilation. In this directory:

```sh
cp .env.example .env
bash start.sh
bash health.sh
bash experiment.sh
```

`start.sh` checks OS, GPU, Docker access and GPU visibility inside the image. It verifies release archives against SHA256SUMS, builds the Node Agent from the downloaded Agent Starter, waits for vLLM and starts the Web server.

To use local release files, download `SHA256SUMS.txt`, `jielliuq-agent-0.3.0.zip`, `jielliuq-lab-0.3.0.zip` and `skimmer-jielliuq-0.3.0.zip` from [v0.3.0](https://github.com/styayur/Jielliuq/releases/tag/v0.3.0) into one directory. Run `bash start.sh --release-dir /path/to/release` with its absolute path. This replaces the GitHub downloads only. The preflight check still pulls the vLLM and Web images.

Configure a Hugging Face token in .env only if the checkpoint needs authorization. For disconnected inference, populate the checkpoint, draft checkpoint and container caches before taking the host offline. Never include .env in an upload.

Open http://127.0.0.1:8080/ on the device or forward the port with `ssh -L 8080:127.0.0.1:8080 user@spark`. The Agent page calls the same-origin experiments route. Each experiment is a fixed wall flight with up to six validated model decisions. `experiment.sh` records the original observations, actions, latencies, token counts, fresh-runtime exact replay, GPU identity and before/after vLLM counters under .runtime/results. For warm measurements run another experiment after startup. `docker compose logs vllm agent` shows startup and experiment errors. Stop with `docker compose down` to retain model caches.

Image, checkpoint and draft-model settings form one recipe. For another Spark memory configuration choose its matching image and flags from NVIDIA’s recipe table and run preflight again. Current acceptance covers Compose configuration and a simulated service chain on the development machine; the release records the separate real hosted-model run. Physical Spark startup, memory use and throughput require hardware measurements.
