import { useEffect, useState } from 'react';
import { Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Drawer, IconButton, InputAdornment, LinearProgress, MenuItem, Paper, Select, Stack, Tab, Tabs, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Add as Plus, AssessmentOutlined, ChatBubbleOutlineOutlined, Close, FilterListOutlined, GroupOutlined, InboxOutlined, MoreHoriz, PersonSearchOutlined, Search, Send, WorkOutlineOutlined } from '@mui/icons-material';
import type { Conversation, Opportunity, Organization, RecruiterApplication } from '@interview/contracts';
import { WorkspaceKpi, WorkspaceLoading, workspaceTokens } from '@interview/design-system';
const { pink, border, ink } = workspaceTokens;
type Page = 'dashboard' | 'opportunities' | 'talent' | 'inbox' | 'settings';
export function Settings() { return <Stack spacing={2.5}><Box><Typography variant="h4" fontWeight={850}>Cài đặt</Typography><Typography color="text.secondary" sx={{ mt: .6 }}>Quản lý hồ sơ doanh nghiệp và thông báo tuyển dụng.</Typography></Box><Card sx={{ border: '1px solid ' + border, boxShadow: 'none' }}><Tabs value={0}><Tab label="Doanh nghiệp" /><Tab label="Thông báo" /><Tab label="Ngôn ngữ" /></Tabs><Divider /><CardContent sx={{ p: 3 }}><Stack spacing={2} maxWidth={620}><TextField label="Tên công ty" defaultValue="TechNova" /><TextField label="Mô tả" multiline minRows={4} defaultValue="Xây dựng đội ngũ công nghệ với dữ liệu minh bạch." /><Button variant="contained" sx={{ alignSelf: 'flex-start', bgcolor: pink }}>Lưu thay đổi</Button></Stack></CardContent></Card></Stack>; }

