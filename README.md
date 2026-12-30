# PhysicsBench · Narnia Labs Engineering AI Leaderboard

**A non-commercial research benchmark for evaluating and ranking AI models in manufacturing and engineering domains.**

**PhysicsBench** is the engineering-design benchmark behind the **Engineering AI Leaderboard** from [Narnia Labs](https://www.narnia.ai/). It evaluates seven tasks covering 3D point clouds, 2D images, tabular data and time series.

> **Live Dashboard:** [https://leaderboard.narnia.ai/](https://leaderboard.narnia.ai/)

---

## About

PhysicsBench is an open, non-commercial research platform designed to objectively evaluate generative and predictive AI models. Models are assessed on standardized datasets derived from real-world manufacturing and engineering applications, and ranked using a composite scoring methodology that balances output quality, distributional fidelity, and resource efficiency.

This benchmark is intended solely for academic and research evaluation purposes.

## Citation

If you use PhysicsBench, its rankings, or its released per-run results in your research, please cite:

> Sang Won Lee, Hyogu Jeong, Namwoo Kang. *PhysicsBench: A Unified Leaderboard for Generative and Predictive Models in Engineering Design and Simulation.* arXiv:2608.24056, 2026. [[abs]](https://arxiv.org/abs/2608.24056)

```bibtex
@misc{lee2026physicsbench,
  title         = {PhysicsBench: A Unified Leaderboard for Generative and Predictive
                   Models in Engineering Design and Simulation},
  author        = {Lee, Sang Won and Jeong, Hyogu and Kang, Namwoo},
  year          = {2026},
  eprint        = {2608.24056},
  archivePrefix = {arXiv},
  primaryClass  = {cs.LG},
  url           = {https://arxiv.org/abs/2608.24056}
}
```

## Benchmark Domains

| Domain | Task | Description |
|--------|------|-------------|
| **3D Field Prediction** | Prediction (point cloud → field) | Per-point engineering fields — displacement, stress & mode shapes (DeepJEB), automotive aero surface/center-plane fields (DrivAerNet), surface + volume CFD fields (DrivAerML), and high-lift aircraft surface pressure & skin friction (HiLiftAeroML) |
| **3D Geometry Generation** | Generation | Evaluates generative models that produce 3D point cloud geometries for engineering components |
| **3D Scalar Prediction** | Prediction (point cloud → scalar) | Global engineering scalars from 3D geometries — mass & modal frequencies (DeepWheel), peak stress & displacement (DeepJEB), aircraft lift, drag & pitching-moment coefficients (HiLiftAeroML) |
| **2D Field Prediction** | Prediction (image → image) | Per-pixel engineering fields from images — z-buffer depth (DeepWheel), FEA stress & displacement (DeepJEB), steady Darcy pressure (PDEBench), and RANS flow (AirfRANS) |
| **2D Image Generation** | Generation | Evaluates generative models on engineering image synthesis tasks |
| **2D Scalar Prediction** | Prediction (image → scalar) | Global engineering scalars from rendered views — mass & modal frequencies (DeepWheel), peak stress & displacement (DeepJEB) |
| **1D Scalar Prediction** | Prediction (tabular / timeseries → scalar) | Tabular regression (Airfoil Self-Noise, UCI Concrete) and turbofan remaining-useful-life from timeseries (NASA C-MAPSS) |

## Evaluated Models

| Domain | Models |
|--------|--------|
| **3D Field Prediction** | Transolver++, Transolver, Transolver-3, LinearNO, HNO, GeoFNO, GeoTransolver, GeoFLARE, DoMINO, PointNet, RegDGCNN |
| **3D Geometry Generation** | 3D-GAN, DeepSDF, PointFlow, ShapeGF, AtlasNet, Diffusion3D |
| **3D Scalar Prediction** | PointNet, PointNet++, PointNet++ Lite, DGCNN, PCT, PCT-Small, Point Transformer, Point Transformer-Small, PointMLP, PointMLP-Elite |
| **2D Field Prediction** | U-Net, ResNet-U-Net, Attention U-Net, U-Net++, SegFormer-B0, FPN-ResNet18, GLPN, DPT-Hybrid |
| **2D Image Generation** | GAN, VAE, DCGAN, LSGAN, WGAN-CP, WGAN-GP, R1GAN, DDPM, VQVAE |
| **2D Scalar Prediction** | SimpleCNN, ResNet-18, ResNet-34, EfficientNet-B0, ConvNeXt-Tiny, DenseNet-121, ViT-Tiny |
| **1D Scalar Prediction** | MLP, FT-Transformer, NODE, TabNet, TabPFN, XGBoost, LightGBM, Random Forest, Gaussian Process, Ridge · *(timeseries)* LSTM, BiLSTM, DCNN, TCN, CNN-LSTM, DAST |

2D image generation uses 50, 100, 200 and 500 training examples for S, M, L and XL. All other tasks use 20, 50, 100 and 200.

## Evaluation Metrics

| Domain | Metrics |
|--------|---------|
| **3D Field Prediction** | MAE, RMSE, MAPE, R², Rel-L2, MAC, Sign Agree, Extremal Agree, Train Time, Infer Time |
| **3D Geometry Generation** | MV-FID, FPD, MMD-CD, COV-CD, 1-NNA-CD, MS-SSIM, Precision, Recall, Density, Coverage, Manifold-Δ, Uniformity-Δ, Train Time, Infer Time |
| **3D Scalar Prediction** | MAE, RMSE, MAPE, R², Rel-L2, MaxAE, Pearson, Spearman, Train Time, Infer Time |
| **2D Field Prediction** | MAE, RMSE, MAPE, R², Rel-L2, PSNR, SSIM (+ AbsRel, sqRel, δ<1.25 on the depth dataset only), Train Time, Infer Time |
| **2D Image Generation** | IS, FID, LPIPS, PSNR, MS-SSIM, Precision, Density, Recall, Coverage, Train Time, Infer Time |
| **2D Scalar Prediction** | MAE, RMSE, MAPE, R², Rel-L2, MaxAE, Pearson, Spearman, Train Time, Infer Time |
| **1D Scalar Prediction** | MAE, RMSE, MAPE, R², Rel-L2, MaxAE, Pearson, Spearman, Train Time, Infer Time |

Quality ranks the applicable output metrics. Quality + Efficiency also accounts for resource use. An empty metric is unavailable. A measured zero remains a valid observation.

Two field-specific choices keep the ranking faithful to quality. MaxAE is not computed for field tasks, because the single worst-pixel error rewards blurry, under-confident "mean" predictions and is therefore anti-correlated with field quality. It stays a ranked metric for scalar tasks, where one error per sample makes it well-behaved. The monocular-depth metrics (AbsRel, sqRel, δ<1.25) are computed only for the depth dataset, where they are meaningful. Everything else, MAPE included, is ranked wherever it is computed.

Models are ranked using **BenchRank**, a graph-based ranking system combining Spearman debiasing with PageRank over a head-to-head dominance graph, plus a viability gate that floors catastrophic-failure outliers and a geometric-mean cross-dataset aggregate.

## Benchmark Pipeline

All models follow a standardized 3-step pipeline to ensure fair comparison:

| Step | Name | Description |
|------|------|-------------|
| **A** | Train & Infer | Train each model under identical conditions (same dataset, scale, epochs) with early stopping, then generate up to 500 samples (capped at the test-split size) from the best checkpoint |
| **B** | Calc Metrics | Compare up to 500 generated vs 500 real samples (capped at the split size) across quality, diversity, and efficiency metrics with ↑/↓ direction indicators |
| **C** | Rank Models | Debias correlated metrics → build head-to-head dominance graph → PageRank scoring → one Total Score per model |

Rankings are generated per dataset size (S/M/L/XL), with a switchable quality-only and quality+efficiency view.

> All reported Train/Infer Time figures are standardized to the NVIDIA RTX PRO 6000 platform for cross-model comparability.

## Reading the results

**Overview** shows the leading model of every task at each training size, then three example results and how a model is ranked. 1D scalar prediction has one row for tabular and one for time-series models, because the two groups share no dataset. The large picture compares a CFD surface-pressure field, in grey, with a published prediction for the same car, in violet. Equal pressure has equal brightness on both sides. The white line between them moves from one side of the car to the other by itself until you drag it. Choose 20 or 200 training cars to change the prediction. Select a picture or its link to open that model and sample in Explorer.

| Example | Model | Output |
|---|---|---|
| HiLiftAeroML | HNO | Surface pressure on a high-lift aircraft, half model shown with its mirror image |
| DeepJEB | HNO | Vertical displacement under vertical loading |
| DeepWheel | DeepSDF | Generated 3D wheel, chosen from 500 and drawn as the surface that the model made. Explorer shows the 8,192 points drawn from it for scoring |

The table **Who leads at each training size** names the model with the highest Quality Total Score for each task at S, M, L and XL. The scores pool the datasets of the task. A bar spans the neighbouring sizes at which one model leads, so a new bar marks a change of leader. The colors follow the training size, from grey for few samples to violet for many, and do not rate a model. Models that score less than 1 point below the best count as equal, and then the leader of the smaller size keeps its place. Select a number of samples to open the ranking at that size, which shows every score.

The scores use the mean of three training runs. A single run can have another leader, even where the score gap is large. A score covers the datasets that a model was run on. GeoFLARE, GeoTransolver, GeoFNO and DoMINO were not run on every 3D field dataset.

Scores are relative to the other models at the same size, so they cannot be compared or averaged across sizes. The site therefore names no overall winner.

### Benchmark

The first visit opens DeepJEB vertical stress at XL with Quality scoring. Select a dataset, target, component and optional axis to refine the results. Where applicable, **All** combines results at that level. Select a concrete problem to open an individual model in Explorer. To compare two models in Analysis, press **Compare two models**, tick two of them and select **Compare selected**.

For a selected 3D vector component, **Samples** counts distinct designs. With all axes selected, two designs produce six panels of results, one for each design and axis. Pin a single axis to see two. Each panel includes ground truth, prediction and absolute error.

### Analysis

The default **Best vs Baseline** comparison uses the Quality leader at the selected size and a reference model for the task.

| Task | Reference model |
|---|---|
| 3D field and scalar prediction | PointNet for the selected output |
| 3D generation | 3D-GAN |
| 2D field prediction | U-Net |
| 2D generation | GAN (Basic) |
| 2D scalar prediction | SimpleCNN |
| Airfoil and Concrete | Ridge |
| C-MAPSS | LSTM |

When the reference ranks first or has no rank, the comparison shows the two highest Quality ranks and explains the substitution. **Top 2** and **Best vs Worst** use the same Quality board. **Quality vs Efficiency** compares the Quality winner with the Quality + Efficiency winner. When they coincide, B is the runner-up on the combined board. **Custom** preserves manual selections when the models remain available.

Use Trajectory to compare scaling, Mathematical to inspect metrics, and Qualitative to compare samples. The 1D calibration chart covers the entire test set. Frontier and Progression highlight the selected models. For 3D fields, Distribution and Disagreement use full-target residuals across components and axes.

### Explorer and 3D controls

Explorer groups models by input dimension and task, then sorts by architecture family and model name. The detail view lets you change the model, size, dataset and available outputs.

- Use **Fit** to frame a cloud, **Reset** to restore the initial view, or **Ortho** for orthographic projection. Drag to rotate, click and then scroll to zoom, and select a field point to inspect its values.
- On touchscreens, drag sideways to rotate and pinch to zoom. An upward or downward swipe scrolls the page. The small shapes in the scalar galleries only rotate, and a pinch there zooms the page.
- Analysis links A/B cameras by default.
- 2D field comparisons use normalized image values and a shared ground-truth range per sample. The error scale uses the pooled 95th percentile, with a maximum-error fallback when the percentile is zero. The colours of a 3D field cover the middle 96% of its ground-truth values. The error scale covers 98% of the errors that all models make on that sample. Values beyond an end take the colour of that end, and the legend marks such ends with ≤ and ≥. Metrics always use every value.

On a phone, the filters of Benchmark, Analysis and Explorer fold behind one line that names the current selection. Select **Change** to open them.

### Saving and sharing

**Save default** remembers a page's settings in the current browser. **Clear default** removes that preference. An explicit link takes precedence. To share a comparison, select the desired filters and copy the Analysis URL. Explorer detail links identify the selected run and output. Camera positions and sample paging are temporary.

## Datasets & Attribution

This benchmark utilizes the following research datasets. All datasets are used strictly within the terms of their respective licenses for non-commercial research purposes.

| Dataset | Source | License |
|---------|--------|---------|
| **DeepJEB** | [Narnia Labs](https://dataset.narnia.ai/) | [ODC-By v1.0](https://opendatacommons.org/licenses/by/1-0/) |
| **DeepWheel** | [Narnia Labs](https://dataset.narnia.ai/) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| **DrivAerNet / DrivAerNet++** | [Mohamedelrefaie/DrivAerNet](https://github.com/Mohamedelrefaie/DrivAerNet) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| **DrivAerML** | [caemldatasets.org/drivaerml](https://caemldatasets.org/drivaerml/) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| **HiLiftAeroML** | [nvidia/HiLiftAeroML](https://huggingface.co/datasets/nvidia/HiLiftAeroML) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| **AirfRANS** | [Bonnet et al., NeurIPS 2022](https://airfrans.readthedocs.io/) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) |
| **PDEBench (Darcy)** | [pdebench/PDEBench, NeurIPS 2022](https://github.com/pdebench/PDEBench) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| **UCI Airfoil Self-Noise / Concrete** | [UCI ML Repository](https://archive.ics.uci.edu/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| **NASA C-MAPSS** | [NASA Prognostics Data Repository](https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/) | U.S. Gov — Public Domain |

> Ashton et al. *HiLiftAeroML.* arXiv:2605.19565, 2026.

> Mohamed Elrefaie, Angela Dai, Florian Padberg. *DrivAerNet++: A Large-Scale Multimodal Car Dataset with Computational Fluid Dynamics Simulations and Deep Learning Benchmarks.* NeurIPS 2024 Datasets and Benchmarks Track.

## Tech Stack

- HTML5 / CSS3 / Vanilla JavaScript
- [Chart.js](https://www.chartjs.org/) — Data visualization
- [PapaParse](https://www.papaparse.com/) — CSV data loading
- [Three.js](https://threejs.org/) — 3D point cloud rendering

## About Narnia Labs

Narnia Labs is an AI technology company revolutionizing the product development process. Our no-code AI platform, **AslanX**, empowers manufacturers with generative and predictive AI capabilities, from design generation to performance evaluation and optimization.

Learn more at [narnia.ai](https://www.narnia.ai/).

## Contact

| Name | Role | Email | LinkedIn |
|------|------|-------|----------|
| **Simon Sang Won Lee** | AI Research Engineer | simon.lee@narnia.ai | [korsangwonlee](https://www.linkedin.com/in/korsangwonlee/) |
| **Paul Hyogu Jeong** | AI Research Engineer | paul.jeong@narnia.ai | [pauljeong96](https://www.linkedin.com/in/pauljeong96/) |

On the site, select a name at the bottom of a page to copy the e-mail address.

## License

This project's **source code** is proprietary and owned by Narnia Labs.

The **datasets** used in this benchmark retain their original licenses as specified by their respective authors. Please refer to the [Datasets & Attribution](#datasets--attribution) section for details.

This benchmark is provided for non-commercial research and academic evaluation only.

Copyright (c) Narnia Labs. All rights reserved.
