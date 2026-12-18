// Data and descriptions for the hero backpropagation computational graph.
// Network: p = w * x, z = p + b, a = ReLU(z), L = 0.5 * (a - y)^2.
// Concrete values: x = 2.0, w = 0.8, b = -0.2, y = 1.0, lr = 0.1.

export const STEPS = [
  {
    label: 'Inputs and parameters',
    phase: 'setup',
    narration:
      'We start with one training example (x = 2.0, target y = 1.0) and current parameters w = 0.8 and b = -0.2. The network has not made a prediction yet.',
  },
  {
    label: 'Multiply (w * x)',
    phase: 'forward',
    narration:
      'Forward pass step 1: the multiply gate computes p = w * x = 0.8 * 2.0 = 1.6. Crucially, the gate caches both inputs (w and x) in memory because it will need them during the backward pass.',
  },
  {
    label: 'Add bias (p + b)',
    phase: 'forward',
    narration:
      'Forward pass step 2: the add gate shifts the product by the bias, producing the pre-activation z = p + b = 1.6 + (-0.2) = 1.4.',
  },
  {
    label: 'Activation (ReLU)',
    phase: 'forward',
    narration:
      'Forward pass step 3: ReLU(z) = max(0, z). Since z = 1.4 > 0, the gate stays open and passes 1.4 straight through as the prediction a = 1.4. The gate records that z was positive.',
  },
  {
    label: 'Compute scalar loss',
    phase: 'forward',
    narration:
      'Forward pass step 4: the loss compares prediction a = 1.4 against target y = 1.0. Half-squared error gives L = 0.5 * (1.4 - 1.0)^2 = 0.08. Our goal is to nudge w and b so L drops.',
  },
  {
    label: 'Backward from loss to z',
    phase: 'backward',
    narration:
      'Backward pass begins at L with dL/dL = 1. The loss derivative is dL/da = a - y = +0.4. Because ReLU was open (z > 0), its local derivative da/dz is 1, so dL/dz = 0.4 * 1 = +0.4.',
  },
  {
    label: 'Gradients for b and w',
    phase: 'backward',
    narration:
      'An add gate copies the upstream gradient unchanged to both inputs: dL/db = +0.4 and dL/dp = +0.4. A multiply gate multiplies the upstream gradient by the other cached input: dL/dw = dL/dp * x = 0.4 * 2.0 = +0.8.',
  },
  {
    label: 'Gradient descent update',
    phase: 'update',
    narration:
      'Backpropagation is done; now the optimizer steps opposite the gradient with learning rate lr = 0.1. w becomes 0.8 - 0.1 * 0.8 = 0.72, and b becomes -0.2 - 0.1 * 0.4 = -0.24. Re-running the forward pass drops L from 0.08 to 0.02.',
  },
];

export const LABELS = STEPS.map((s) => s.label);

export const INFO = {
  x: {
    kind: 'Input',
    title: 'Input x = 2.0',
    body: 'A fixed feature from the training dataset. We do not update `x` during training, though its value directly scales `dL/dw`.',
    fields: [
      ['value', '2.0'],
      ['dL/dx', 'dL/dp * w = +0.32'],
    ],
  },
  w: {
    kind: 'Parameter',
    title: 'Weight w',
    body: 'A learnable parameter. Its gradient `dL/dw = +0.8` means increasing `w` increases the loss, so gradient descent subtracts `lr * 0.8` from `w`.',
    fields: [
      ['before', '0.80'],
      ['gradient dL/dw', '+0.80'],
      ['after (lr=0.1)', '0.72'],
    ],
  },
  b: {
    kind: 'Parameter',
    title: 'Bias b',
    body: 'A learnable offset added before the activation. Because it enters through an add gate, its gradient equals `dL/dz` directly.',
    fields: [
      ['before', '-0.20'],
      ['gradient dL/db', '+0.40'],
      ['after (lr=0.1)', '-0.24'],
    ],
  },
  y: {
    kind: 'Target',
    title: 'Target label y = 1.0',
    body: 'The ground-truth output from the training set. The loss measures how far the prediction `a` sits from `y`.',
    fields: [['value', '1.0']],
  },
  mul: {
    kind: 'Gate',
    title: 'Multiply gate (p = w * x)',
    body: 'A multiply gate is a gradient switcher: the local derivative with respect to `w` is `x`, and with respect to `x` is `w`.',
    fields: [
      ['forward', 'p = 0.8 * 2.0 = 1.6'],
      ['local dp/dw', 'x = 2.0'],
      ['backward dL/dw', '0.4 * 2.0 = +0.8'],
    ],
    note: 'This is why frameworks cache forward inputs in memory during training.',
  },
  add: {
    kind: 'Gate',
    title: 'Add gate (z = p + b)',
    body: 'An add gate is a gradient distributor: both local derivatives `dz/dp` and `dz/db` equal `1`, so it copies the upstream gradient `dL/dz` unchanged to both inputs.',
    fields: [
      ['forward', 'z = 1.6 + (-0.2) = 1.4'],
      ['local dz/dp, dz/db', '1, 1'],
      ['backward dL/dp, dL/db', '+0.4, +0.4'],
    ],
  },
  relu: {
    kind: 'Activation',
    title: 'ReLU gate (a = max(0, z))',
    body: 'Rectified Linear Unit. When `z > 0`, the local slope is `1` and the gradient flows through untouched. When `z <= 0`, the slope is `0` and the gradient is blocked.',
    fields: [
      ['forward', 'a = max(0, 1.4) = 1.4'],
      ['local da/dz', '1 (since z > 0)'],
      ['backward dL/dz', '0.4 * 1 = +0.4'],
    ],
  },
  loss: {
    kind: 'Loss',
    title: 'Squared error L = 0.5 * (a - y)^2',
    body: 'Measures the gap between prediction `a` and target `y`. The `0.5` factor cancels the exponent `2` when differentiating, giving `dL/da = a - y`.',
    fields: [
      ['before update', 'L = 0.5 * (1.4 - 1.0)^2 = 0.08'],
      ['derivative dL/da', '1.4 - 1.0 = +0.4'],
      ['after update', 'L = 0.5 * (1.2 - 1.0)^2 = 0.02'],
    ],
  },
  edgeP: {
    kind: 'Signal',
    title: 'Intermediate value p',
    body: 'Carries `p = 1.6` forward to the add gate, and receives `dL/dp = +0.4` backward from the add gate.',
    fields: [
      ['forward p', '1.6'],
      ['backward dL/dp', '+0.4'],
    ],
  },
  edgeZ: {
    kind: 'Signal',
    title: 'Pre-activation z',
    body: 'Carries `z = 1.4` forward into ReLU, and receives `dL/dz = +0.4` backward from ReLU.',
    fields: [
      ['forward z', '1.4'],
      ['backward dL/dz', '+0.4'],
    ],
  },
  edgeA: {
    kind: 'Signal',
    title: 'Prediction a',
    body: 'The neuron output `a = 1.4`. Since `a > y`, `dL/da = +0.4` is positive: increasing `a` makes the error worse.',
    fields: [
      ['forward a', '1.4'],
      ['backward dL/da', '+0.4'],
    ],
  },
  update: {
    kind: 'Optimizer',
    title: 'Gradient descent step',
    body: 'Each parameter moves opposite its gradient: `theta_new = theta - lr * (dL/dtheta)`. Backpropagation computes the direction; the optimizer applies the step.',
    fields: [
      ['learning rate lr', '0.1'],
      ['w update', '0.80 - 0.1 * 0.80 = 0.72'],
      ['b update', '-0.20 - 0.1 * 0.40 = -0.24'],
      ['new loss', '0.02 (75% lower)'],
    ],
  },
};
