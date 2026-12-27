---
title: Machine Learning Landscape
description: "The fundamental concepts and vocabulary of machine learning: supervised vs unsupervised, batch vs online, instance-based vs model-based."
date: 2023-03-11
draft: false
categories:
  - Machine Learning
lastmod: 2023-03-11
cover: /blog/machine-learning-landscape/machine_learning_landscape_cover.png
slug: machine-learning-landscape
tags:
  - machine learning
---

The first ML application that really became mainstream, improving the lives of hundreds of millions of people, took over the world back in the 1990s: the spam filter.

## What is Machine Learning?
Machine learning is the science (and art) of programming computers so they can learn from data.

More general definition:
> [Machine learning is the] field of study that gives computers the ability to learn without being explicitly programmed.
>
> -- *Arthur Samuel, 1959*

The examples that the system uses to learn are called the training set. Each training example is called a training instance (or sample). The part of a machine learning system that learns and makes predictions is called a model. Neural networks and random forests are examples of models.

## Traditional vs Machine Learning Approach
In traditional programs, a developer designs logic or algorithms to solve a problem (Figure 1). The program applies this logic to input and computes the output.

![Flowchart of the traditional approach: study the problem, write rules, evaluate, analyze errors, and repeat until launch](/blog/machine-learning-landscape/traditional_approach.png)

*Figure 1. The traditional approach*

But in machine learning, a model is built from the data, and that model is the logic (Figure 2). ML programs have two distinct phases: Training and Inference.

![Flowchart of the machine learning approach: study the problem, train a model on data, evaluate, analyze errors, and repeat until launch](/blog/machine-learning-landscape/machine_learning_approach.png)

*Figure 2. The machine learning approach*

## Why use Machine Learning?
Machine learning is great for:
- Problems for which existing solutions require a lot of fine-tuning or long lists of rules
- Complex problems for which using a traditional approach yields no good solution
- Fluctuating environments (a machine learning system can easily be retrained on new data, always keeping it up to date)
- Getting insights about complex problems and large amounts of data

*Digging into large amounts of data to discover hidden patterns is called data mining, and machine learning excels at it.*

## A Few Examples of Applications
Let's look at some concrete examples of machine learning tasks, along with the techniques that can tackle them. This will give you a sense of the incredible breadth and complexity of the tasks that machine learning can easily tackle.

- *Analyzing images of products on a production line* — This is image classification, typically performed using CNNs or sometimes transformers
- *Detecting tumors in brain scans* — This is semantic image segmentation, using CNNs or transformers
- *Automatically flagging offensive comments on discussion forums* — This is natural language processing (NLP), and more specifically text classification, which can be tackled using RNNs and CNNs
- *Making your app react to voice commands* — This is speech recognition, which requires processing audio samples: since they are long and complex sequences, they are typically processed using RNNs, CNNs, or transformers
- *Detecting credit card fraud* — This is anomaly detection, which can be tackled using isolation forests, Gaussian mixture models, or autoencoders
- *Recommending a product that a client may be interested in, based on past purchases* — This is a recommender system
- *Building an intelligent bot for a game* — This is often tackled using reinforcement learning, which is a branch of machine learning that trains an agent to pick the actions that will maximize the rewards over time, within a given environment

## Types of Machine Learning Systems
There are so many different types of machine learning systems that it is useful to classify them in broad categories, based on the following criteria:
- How they are supervised during training (training supervision)
- Whether or not they can learn incrementally on the fly (online vs batch learning)
- Whether they can work by simply comparing new data points to known data points, or instead by detecting a predictive model (instance-based vs model-based learning)

These criteria are not exclusive; you can combine them in any way you like. For example, a state-of-the-art spam filter can be an online, model-based, supervised learning system.

Let's look at each one of these categories a bit more closely.

### Training Supervision
ML systems can be classified according to the amount and type of supervision they get during training. There are many categories, but we will discuss the main ones:

#### Supervised learning
The training set you feed to the algorithm includes the desired solutions, called labels. A typical supervised learning task is classification.

#### Unsupervised learning
The training data is unlabeled and the system tries to learn without a teacher. Visualization algorithms, anomaly detection, and dimensionality reduction are a few examples of unsupervised learning.

#### Semi-supervised learning
Since labeling data is usually time-consuming and costly, you will often have plenty of unlabeled instances, and few labeled instances. Some algorithms can deal with data that's partially labeled. Most semi-supervised learning algorithms are combinations of unsupervised and supervised algorithms. 

Some photo-hosting services, such as Google Photos, are good examples of this. Once you upload all your family photos, it automatically recognizes people in multiple photos and groups them, so you can add one label per person and it is able to name everyone in every photo.

#### Self-supervised learning
Another approach to machine learning involves actually generating a fully labeled dataset from a fully unlabeled one. Again, once the whole dataset is labeled, any supervised learning can be used. This approach is called self-supervised learning.

*Transferring knowledge from one task to another is called transfer learning.*

#### Reinforcement learning
The learning system, called an agent in this context, can observe the environment, select and perform actions, get rewards or penalties in return. It must then learn by itself what is the best strategy, called a policy, to get the most reward over time. A policy defines what action the agent should choose when it is in a given situation.

### Batch vs Online Learning
#### Batch learning
In batch learning, the system is incapable of learning incrementally: it must be trained using all the available data. This will generally take a lot of time and computing resources, so it is typically done offline.

First the system is trained, and then it is launched into production and runs without learning anymore; it just applies what it has learned.

#### Online learning
In online learning, you train the system incrementally by feeding it data instances sequentially, either individually or in small groups called mini-batches. Each learning step is fast and cheap, so the system can learn about new data on the fly, as it arrives.

A big challenge with online learning is that if bad data is fed to the system, the system's performance will decline, possibly quickly (depending on the data quality and learning rate).

### Instance-Based vs Model-Based Learning
#### Instance-based learning
The system learns the examples by heart, then generalizes to new cases by using a similarity measure to compare them to the learned examples.

#### Model-based learning
Another way to generalize from a set of examples is to build a model of these examples and then use that model to make *predictions*.

Model selection consists in choosing the type of model and fully specifying its architecture. Training a model means running an algorithm to find the model parameters that will make it best fit the training data, and hopefully make good predictions on new data.

## Summary
Machine learning is about making machines get better at some task by learning from data, instead of having to explicitly code rules.
There are so many different types of ML systems: supervised or not, batch or online, instance-based or model-based.
